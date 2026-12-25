# Fly to a magnetar: sources, checks, what is left out

Code: `src/physics/magnetar.ts` (numbers, words), `src/shows/magnetar.ts` (picture). Tests: `tests/magnetar.test.mjs`. No outside code was copied.

## The three stars
| | Field, T (surface, over the equator) | Turn, s | X-rays, W | Source |
|---|---|---|---|---|
| SGR 1806−20 | 2e11 (tables give 2.0 to 2.4e15 gauss) | 7.5 (7.47 to 7.60, slowing) | 6e28: 1.6e28 from 2 to 10 keV ([McGill table](https://www.physics.mcgill.ca/~pulsar/magnetar/main.html)) and 4.3e28 from 20 to 100 keV ([Mereghetti and others 2005](https://arxiv.org/abs/astro-ph/0411695)), at 8.7 kpc | [McGill catalogue](https://arxiv.org/abs/1309.4167); [Woods and others](https://arxiv.org/abs/astro-ph/0602402) |
| SGR 1935+2154 | 2.2e10 | 3.24 | 1.7e27 (from memory) | Israel and others 2016, quoted in [2005.11178](https://arxiv.org/abs/2005.11178); distance 4 to 12.5 kpc |
| Geminga | 1.6e8 | 0.237 | 6.4e24: 500,000 K over 12 km | from memory of the tables |

Every star: 1.4 Suns, 12 km. Its light is taken as a black body over the whole ground; in truth small patches are hotter, and the hardest rays of the strongest ones are not a glow (left out of the heat).
Geminga sends out about 480 times more in gamma rays ([Fermi](https://arxiv.org/abs/1007.1142)), left out here and said on the page.

## Formulas
- Field r⁻³, light r⁻². Inside the light cylinder (c P / 2π, 360,000 km for SGR 1806−20) only; beyond it the field falls as 1/r and the page says that a wind carries it off.
- Dose: 0.7 m², 70 kg, all rays stopped; 5 gray are a deadly dose (death takes days to weeks). Soft X-rays stop in the skin, so the mean over the whole body holds for the hard ones only. Hull: a black ball that turns, (F / 4σ)^¼; steel melts at about 1800 K.
- Marks: bank card stripe 0.03 T (old, weak stripes); hospital scanner 3 T; strongest steady laboratory magnet 45 T; atoms 2.35e5 T (atomic unit of the field); empty space 4.41e9 T (critical field; the splitting
  of light there is predicted, first hints in the light of one neutron star). The often quoted 1,000 km comes out as 1,100, "half way to the Moon" for bank cards as 230,000 km.
- Stretch: 2 G M h / r³ with h = 1.8 m. "Tears you": 100 g between head and feet, about 12 times your weight at the waist (our border).
- Brightness to the eye: black body at 550 nm compared with the Sun. Real magnetars look brighter than this rule says ([4U 0142+61](https://arxiv.org/abs/astro-ph/0011561)).
- Bending of light near the star: Beloborodov's rule 1 − cos α = (1 − cos ψ)(1 − rs / R): 76% of the ground is seen at once from far away, 58% from 41 km. The picture uses the rule for far away.

## The flash
2e46 erg at 15 kpc ([Palmer and others 2005](https://arxiv.org/abs/astro-ph/0503030)), moved to 8.7 kpc: 6.7e45 erg, the Sun's light of 56,000 years. About 0.2 s, then a fading tail of about 380 s that
beats with the turning. For other settings the energy grows with the square of the field (our rule); below 1e10 T no quake is shown (our border).

## Made up or left out
The lines can be seen; the crust, the cracks, the fireball's look; the axis is 35 degrees off the turning axis; field twists, the wind, radio beams; how light and matter behave in such a field. A fast star
(Geminga) is shown turning once in 3 seconds, and the page says so.
