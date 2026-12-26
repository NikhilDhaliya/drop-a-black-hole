# How stars and their ends are drawn: sources

Files: `src/scene/star.ts`, `src/scene/blast.ts`, `src/scene/blast-noise.ts`, `lab/star.*`, `lab/blast.*`.

No pictures, textures or data files are used. Every star is worked out in the shader from one small block of noise that the
page makes for itself when it starts; the gas of a dying star from two more blocks (`blast-noise.ts`) that the graphics card
fills in the first frames, a few slices a frame. No code was copied. The table lists the published formulas and ideas the code
is written from. The links were written from memory and were not opened again while writing this file.

| What | Where | Source | Licence |
| --- | --- | --- | --- |
| Colour of a hot body: the fit to the CIE 1931 curves | `blackbody()` in `star.ts` | Wyman, Sloan and Shirley 2013, "Simple Analytic Approximations to the CIE XYZ Color Matching Functions", [JCGT 2(2)](https://jcgt.org/published/0002/02/01/) | A published formula; written out by hand |
| Planck's law, second radiation constant 0.014387769 m K; XYZ to linear sRGB matrix | `blackbody()`, `glowOf()` | CODATA 2018; IEC 61966-2-1 | Constants |
| Dither against banding ("interleaved gradient noise", one line) | `ign()` in `star.ts` | J. Jimenez 2014, "Next Generation Post Processing in Call of Duty: Advanced Warfare", [slides](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/) | A published formula |
| Random numbers for the noise block ("mulberry32") | `rng()` in `star.ts` | Tommy Ettinger | Public domain |
| Cell noise (distance to the nearest cell centre and to the nearest wall) | `noiseBlock()` | The idea of S. Worley 1996, "A Cellular Texture Basis Function" | Idea only, own code |
| Cells of unequal size: each centre has its own reach (a weighted Voronoi pattern), and the block is bent by sine waves so the walls curve | `noiseBlock()` | A textbook idea (multiplicatively weighted Voronoi diagrams) | Idea only, own code |
| Smooth read of the noise when it is shown very large (the fraction of the texel position is eased before the lookup) | `NS()` in `star.ts` | The idea of I. Quilez, "improved texture interpolation", [article](https://iquilezles.org/articles/texture/) | Idea only, own code |
| Warping one layer of noise by another, and ridged lines from the middle value of a smooth field | giants in `star.ts`, both blocks in `blast-noise.ts` | Ideas of K. Perlin 1985 (turbulence) and F. K. Musgrave (ridged noise), in "Texturing and Modeling: A Procedural Approach" | Ideas only, own code |
| Smooth noise from random slopes on a grid | `gradient()` | The idea of K. Perlin 1985 | Idea only, own code |
| Drawing a second, smaller picture from inside `onBeforeRender` (the gas is worked out on fewer pixels and pasted in) | `BlastView` in `blast.ts`, `bake()` in `blast-noise.ts` | The order of steps follows [three.js Reflector](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/objects/Reflector.js) | MIT; own code |
| Mixing whole numbers into random ones ("lowbias32", three lines) | `mixb()` in `blast-noise.ts` | Chris Wellons 2018, "Prospecting for Hash Functions", [article](https://nullprogram.com/blog/2018/07/31/) | Public domain (Unlicense) |
| Smooth noise and cell noise that repeat after a whole number of cells, so the blocks have no seam | `gn()`, `cells()` in `blast-noise.ts` | Ideas of K. Perlin 1985 and S. Worley 1996 | Idea only, own code |
| Light added up and dimmed by dust step by step along the line of sight | both shaders in `blast.ts` | N. Max 1995, "Optical Models for Direct Volume Rendering", IEEE TVCG 1(2) | A published formula |
| Thin sheets of gas added up exactly between two steps: the sheet shines as (1 + x^2)^-1.5 across its thickness, whose sum is x / sqrt(1 + x^2) | `F()`, `thin()`, `skins()`, `shells()` in `blast.ts` | Own idea; the integral is in any table | Own code |
| Threads where one family of sheets meets evenly spaced levels of a second field | the web in `blast.ts` | Own idea | Own code |
| The error function, for the sum of a soft round glow along a line | `erf()` in `blast.ts` | S. Winitzki 2008, "A handy approximation for the error function and its inverse" | A published formula |
| Building the shader programs in the background before they are needed | `warm()` in `blast.ts` | three.js `compileAsync` is called, nothing copied | MIT (three.js) |

## Numbers and what they come from

Stars
- Convection cells: the Sun's are about 1,000 km wide and live for minutes. A bigger, cooler star has fewer and far larger
  ones, and a red supergiant only a handful over its whole face (Schwarzschild 1975, ApJ 195, 137; Freytag, Steffen and
  Dorch 2002). The code draws about 23 cells across the Sun's face and 1 to 3 across a supergiant's. Real pictures used to judge the look: the Sun from the Inouye and Swedish solar telescopes and SDO; Betelgeuse
  from the VLT ([ESO 2009](https://www.eso.org/public/news/eso0927/), [ESO 2021](https://www.eso.org/public/news/eso2109/));
  pi1 Gruis (Paladini et al. 2018, Nature 553, 310, [ESO](https://www.eso.org/public/news/eso1741/)).
- The Sun's axis leans 7.25 degrees from the plane of the planets. Every star is given the same lean.
- Edge darker than the middle: the usual linear law, strongest for cool stars. The edge is also redder, because there you
  see higher, cooler gas; the same rule colours the lanes between grains and the rifts of a supernova fireball.
- Grains: bright in the middle with thin darker lanes, sizes unequal (Inouye telescope first light, 2020). Giants: a few
  huge soft cells with darker gas sinking between them (Freytag's CO5BOLD models; R Doradus, Vlemmings et al. 2024,
  Nature 633, 323).
- Red dwarfs: large dark spots that can cover a good part of the face, as Doppler pictures of active cool stars show
  (Strassmeier 2009, A&A Rev. 17, 251).
- Hot blue stars: no boiling skin. They show a mild edge darkening, weak slow patches and a fast wind (Castor, Abbott and
  Klein 1975, ApJ 195, 157). The patches are a guess at a size nobody has seen.
- Sunspots, the bright net near the edge, the red rim and the arches glow in hydrogen's red light (656.3 nm).
- Neutron star: the beams leave along the magnetic axis, here 50 degrees from the spin axis.

Supernova
- Size: the star's radius + speed x time, nothing else. One km/s is 0.211 AU a year.
- First light: the blast reaches all of the surface within minutes. But light from the edge of the disc has further to
  travel to you than light from its middle, by the star's radius. Light needs 499 seconds to cross one AU, so for a red
  supergiant of 6.5 AU the brightening starts in the middle and takes about 55 minutes to sweep out to the edge (Waxman
  and Katz 2017, "Shock Breakout Theory", [arXiv:1607.01293](https://arxiv.org/abs/1607.01293)). Small lumps in the
  surface make the front a little uneven (Goldberg, Jiang and Bildsten 2022, arXiv:2206.04134).
- Cooling fireball: about 20,000 K after one day, falling as time to the power -0.45 (Rabinak and Waxman 2011,
  [arXiv:1002.3414](https://arxiv.org/abs/1002.3414)). It is held between 250,000 K and 5,800 K.
- About 100 days at close to 6,000 K while the hydrogen clears (the "plateau" of ordinary type II supernovae), then the ball
  thins and you see into it: the glowing embers are kept hot by radioactive cobalt.
- Months to years: a cloud, lit from inside by radioactive cobalt (half of it is gone every 77 days) and later titanium.
  It clumps as it thins. Dust forms in the inner part after one to two years and hides what is behind it, as in
  SN 1987A (Lucy et al. 1989; Matsuura et al. 2011, Science 333, 1258).
- Hundreds of years: knots and clumps in a broken shell, with bulges, holes and one brighter side, as mapped in
  Cassiopeia A (Milisavljevic and Fesen 2015, Science 347, 526, [arXiv:1501.07283](https://arxiv.org/abs/1501.07283)).
- About a thousand years: a cage of fine, branching threads round a hazy, pale blue-white glow, as in the Crab Nebula
  (Hester 2008, ARA&A 46, 127). The glow is light from fast electrons that a spinning neutron star feeds. It is drawn only
  when a neutron star is left: not after a black hole.
- Thousands of years: the blast has swept up the gas between the stars and is a thin, rippled skin. Where you look along
  the skin it shows as bundles of fine bright lines; seen flat on it is nearly invisible (Hester 1987, ApJ 314, 187, on
  the Cygnus Loop). Oxygen's light runs a little ahead of hydrogen's (Blair et al. 2005, AJ 129, 2268).
- Red is hydrogen, nitrogen and sulphur light (656 to 673 nm), teal is oxygen light (496 and 501 nm).
- Real pictures looked at to judge all this (none was copied or stored): the Crab Nebula, Cassiopeia A, the Veil Nebula
  and SN 1987A from Hubble.

Planetary nebula
- Speed about 20 to 30 km/s. A barrel of gas that is thin at both ends, seen as a ring when you look along it: blue and
  teal inside (helium and oxygen light), amber where that adds to hydrogen's, red at the outer edge: the Ring Nebula
  (O'Dell et al. 2013, AJ 145, 92) and the Dumbbell.
- Old shells have thousands of small dense knots at the inner wall. The star's light eats at the side that faces it, which
  glows, and each knot casts a tail of shadowed gas straight away from the star: the Helix Nebula (O'Dell and Handron
  1996, AJ 111, 1630). The code draws 2,600 of them (1,400 on a phone); the Helix has about ten times as many.
- Young shells are small and bright, with a second bubble inside the first, and round them fine, evenly spaced older
  shells from the star's last pulses, one every 1,500 years or so: the Cat's Eye Nebula (Balick, Wilson and Hajian 2001,
  AJ 121, 354).
- Real pictures looked at to judge (none was copied or stored): the Ring, Helix, Cat's Eye and Dumbbell nebulae from Hubble.

A star that falls straight into a black hole
- Every star here that does this has already lost its hydrogen: about as wide as the Sun and very hot. For such a star the
  sums give a flash of about a second, some hundred million Suns bright and mostly ultraviolet, then about a thousandth of a
  Sun of gas at about 2,000 km/s that glows ten times fainter than the star did, for about a day. Then nothing is left to see
  (Fernandez and others 2018, [arXiv:1710.01735](https://arxiv.org/abs/1710.01735), table 3 and section 5). The months of weak
  red glow (Lovegrove and Woosley 2013, [arXiv:1303.5055](https://arxiv.org/abs/1303.5055)) belong to red supergiants;
  the one good candidate seen so far is N6946-BH1 (Adams et al. 2017, [arXiv:1609.01283](https://arxiv.org/abs/1609.01283)).

## Real or made up
- Real: sizes, expansion, the order of events and their lengths, the colours of the kinds of light, the true colour of each
  temperature.
- Chosen for the eye: brightness. A screen cannot show a surface 100 times brighter than the Sun's, so brightness follows about
  the fourth root of the true value. Thin gas is shown far brighter than an eye would see it.
- Chosen for the eye: the boiling runs faster than real, and at every zoom the cells are drawn at a size you can see. The
  few huge cells of a giant are about right; the Sun's real cells are far too small to see from a distance, so bigger ones
  are drawn in their place.
- Made up: where each spot, arch, knot and thread sits. They are noise with the right sizes and shapes, not a map of any star.
- Made up: the beams of a neutron star are drawn as visible light so that you can find it. Real ones are mostly radio waves. It turns once a second here; real young ones turn 10 to 30 times (the Crab pulsar 29.5, Vela 11.2), which would only flicker, and quick flicker can harm some people.
- Until its light has broken through everywhere, the dying star is drawn as it was. Light needs time to cross it: the middle of the disc lights up first, the edge last.
- Chosen for the eye: the Sun, red dwarfs and the cooling fireball are drawn more orange and red than their true
  temperature colour. The picture is squeezed to fit a screen, which washes colour out; the true colour of 5,772 K comes
  out as a cream disc. The middle of the disc keeps the true colour, the cooler parts are pushed redder.
- Chosen for the eye: a star is dimmed when you come close, so that the grains show; a near Sun would be a white screen.
- Chosen for the eye: the first light is held back while it sweeps over the disc, or its glare would hide the sweep. The
  blinding flash comes when all of the disc is lit.
- A camera's colour: the first light is so hot that most of it is ultraviolet. It is drawn violet-blue, as a camera shows
  it. The colours of the gas are those of photographs taken through filters for hydrogen, oxygen and sulphur light.
- Chosen for the eye: inside an old, thin shell the picture is exposed about four times longer, as a camera would be, or
  there would be almost nothing to see.
- How the gas is drawn: a true sum of light and dust along every line of sight through a cloud with depth, in about 40
  steps. Sheets thinner than a step are added up exactly (see the table), so nothing is grainy and nothing flickers.
  Everything is measured in blast radii, so the pattern grows with the gas and depends on nothing but the time since the end.
- Made up: the shapes. The sheets, threads, knots and clumps are noise with about the right sizes, not the outcome of the
  flow of gas. Gas very close to the camera is faded out, or it would fill the picture with one colour.
- Not shown: light echoes, the ring of older gas that SN 1987A lit up, the jets some remnants have, and the slow fading
  of each thread on its own.
