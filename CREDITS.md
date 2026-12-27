# Credits

The code in this repository is under the MIT licence. Everything below keeps its own licence.

| What | Where it is used | Source | Licence |
| --- | --- | --- | --- |
| Planet, Moon and Milky Way pictures | `public/tex` | [Solar System Scope](https://www.solarsystemscope.com/textures/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Resized and saved as WebP. The Milky Way is also made brighter and softer. Io, Europa, Ganymede, Callisto, Titan and Pluto have no picture of their own: they are drawn from the Moon's or Venus's, tinted. |
| Pictures of the ground for impacts and for the Moon rocket | `public/tex/map-*` | NASA Blue Marble through [GIBS](https://gibs.earthdata.nasa.gov), [USGS The National Map](https://basemap.nationalmap.gov); each one in `docs/credits-impact.md` and `docs/credits-rocket.md` | public domain |
| The Moon from close by | `public/tex/moon-4k`, `moon-slope` | NASA [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), from the Lunar Reconnaissance Orbiter | public domain |
| Stars in the sky | `public/data/stars.bin`, `stars-faint.bin` | [HYG Database](https://codeberg.org/astronexus/hyg) 4.1 by David Nash | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cut down to the brighter stars and turned to the plane of Earth's orbit. |
| Voice and music of the films | `public/films` | Made with [ElevenLabs](https://elevenlabs.io): a ready-made computer voice (George) and Eleven Music. No known narrator was imitated. | Not under the MIT licence, and not in this repository: only the page itself plays them. Without them a film runs with written words. |
| The asteroids | `public/data/asteroids-2026-12-26` | [MPC Orbit (MPCORB) Database](https://www.minorplanetcenter.net/iau/MPCORB.html) of the Minor Planet Center, the list of 26 December 2026 | Its own terms, not MIT: programs may include it if the words at the head of the list and the name of the Minor Planet Center go with it, and say where a new list is to be had. All of that is in `README.txt` beside the files. Only orbit and magnitude are kept, rounded. |
| How dense Saturn's ring is | `PROFILE` in `src/physics/saturnring.ts` | [Cassini UVIS, star beta Centauri behind the ring, 18 August 2008](https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB): J. Colwell, R. Jerousek, T. Becker, L. Esposito, CO-SR-UVIS-HSP-2/4-OCC-V3.0, NASA Planetary Data System, 2020 | public domain. Averaged over 100 km. |
| Star clusters round the Milky Way | `CLUSTERS` in `src/scene/galaxy.ts` | [Catalogue of globular clusters](https://physics.mcmaster.ca/~harris/mwgc.dat) by William E. Harris, McMaster University: Harris 1996, AJ, 112, 1487 (2010 edition) | Its own terms, not MIT: free for everybody; whoever passes the data on must name this website as the source and may not charge a fee for it. Cut down to four numbers for each cluster. |
| Where the planets start | numbers in `src/physics/world.ts` | [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/), JPL Solar System Dynamics | No licence stated |
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) | Jupiter's moons, and dates far from today | Copyright (c) Don Cross | MIT, in the words given below |
| [three.js](https://threejs.org) | 3D drawing | Copyright © 2010-2026 three.js authors | MIT, in the words given below |
| Coefficients of the integrator | `src/physics/world.ts` | [SciPy](https://scipy.org), after DOP853 by E. Hairer and G. Wanner | BSD 3-Clause, below |
| Colour curves of the eye (CIE 1931) | `src/physics/star.ts` | table from [colour-science](https://www.colour-science.org) | BSD 3-Clause, below |
| DINish | `public/fonts` | [DINish](https://github.com/playbeing/dinish) by Bert Driehuis, after DIN 1451 | [SIL Open Font License 1.1](https://openfontlicense.org), full text in `/fonts/OFL.txt` |
| Random numbers in the shaders | `src/scene/noise.ts` | [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins | MIT, below. Changed. |

The papers behind the physics, what was simplified, and where science itself is not sure: `docs/credits-star.md` (how stars live
and die), `docs/credits-world.md` (gravity and the experiments), `docs/credits-hole.md` (black holes), `docs/credits-starlook.md` (how stars and
explosions are drawn), `docs/credits-ui.md` (numbers in the words),
`docs/credits-places.md` and `docs/credits-galaxy.md` (real places), `docs/credits-build.md` (own systems), `docs/credits-films.md` (every line the narrator says), `docs/credits-sounds.md` (the sounds), `docs/credits-wreck.md` (Earth torn apart by the 1 cm black hole), `docs/credits-belt.md` (the asteroids), `docs/credits-saturnring.md` (Saturn's ring out of single pieces), and one file for each show under
"See it happen": `docs/credits-cosmos.md`, `-sizes`, `-drop`, `-ring`, `-planets`, `-storm`, `-impact`, `-fall`, `-shred`, `-merge`, `-magnetar`, `-hawking`, `-fast`, `-collide`, `-rocket`, `-clocks`, `-shell`, `-others`. Today's puzzle: `docs/daily.md`.
On the page itself all of this stands under "Where the numbers come from", with links.

## Hash without Sine

```text
Copyright (c) 2014 David Hoskins.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## SciPy

```text
Copyright (c) 2001-2002 Enthought, Inc. 2003, SciPy Developers. All rights reserved. Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met: 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer. 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution. 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission. THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## colour-science

```text
Copyright 2013 Colour Developers

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
