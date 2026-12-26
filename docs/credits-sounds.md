# The sounds of space: sources, checks, what is made up

Code: `src/sounds/` (one file for each source, `tools.ts` for what they share). Tests: `tests/sounds.test.mjs`. No outside code, recording or sound file was used: every sound is worked out from the numbers below when it is asked for.
**Nobody could hear any of this out there.** It is hits in a detector, light, radio waves, X-rays, or shaking space, turned into sound. Each sound carries its own honest sentence (`line`).

| Sound | Speed | What sets it |
|---|---|---|
| `neutrinos` The 25 clicks of supernova 1987A | true | measured times and energies |
| `sun`, `sun-deep` The Sun ringing | 168,000 and 42,000 times faster | measured notes, widths, strengths |
| `vela`, `planets`, `crab` Three pulsars | true | measured turning and shape of the radio flash |
| `flare` The flash of a magnetar | true, but the wait of 142 s is cut to 2 s, and 4 of about 50 turns are heard | measured X-rays |
| `flare-glow` The heartbeat after the flash | 10 times faster | measured X-rays |
| `failing`, `failing-slow` A star becomes a black hole | true, and 4 times slower and lower | a computer model |

## Supernova 1987A
- **Kamiokande-II, 12 hits** (time after its first, energy of the electron or positron, not of the neutrino): the team's own [conference paper](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/8ADB8A75CA685B0CA51963158AA8F0A3/S0252921100094082a.pdf/observation_of_a_neutrino_burst_from_the_supernova_sn1987a_the_kamiokandeii_collaboration.pdf), Table I. **IMB, 8 hits, and Baksan, 5 hits:** [Vissani's review](https://arxiv.org/abs/1409.4710), the same in [Loredo and Lamb](https://arxiv.org/abs/astro-ph/0107260). The first papers of 1987 and 1988 were not opened; Baksan's own paper of 1989 has energies that differ by up to 3%.
- **The three clocks.** Only IMB's was good (0.05 s). Kamiokande's was good to a minute, Baksan's to +2/−54 s. They are lined up by a statistical fit of 2026 ([Bozza and others](https://arxiv.org/abs/2605.06401)): first hits at 41.350, 41.374 and 41.392 s after 7:35 UT, each good to 0.1 to 0.17 s. So the rhythm inside one detector is exact, and the order of hits from different detectors that lie close together is not known.
- **Not all are neutrinos from the star.** The team left out its sixth hit; one analysis expects about 5.6 false hits in the longer Kamiokande list and 1 in Baksan's. We play all 25. Kamiokande's four late, weak hits are left out, as is usual.
- Kamiokande was silent for 7.3 s between its ninth and tenth hit. A member of the team thinks that its tape recorder may have paused ([Oyama 2021](https://arxiv.org/abs/2108.01783)); it cannot be checked.
- **Made up:** the click. 40 Hz for each MeV (252 to 1560 Hz), loudness as the root of the energy, fading in 55 ms, a tone colour for each detector, Kamiokande left, Baksan in the middle, IMB right, a soft echo.

## The Sun
- **65 notes** of the quiet Sun, l = 0 to 3, 1,810 to 3,984 microhertz: Birmingham's telescopes, 8,640 days ([Broomhall and others 2009](https://arxiv.org/abs/0903.5219), Table 3).
- **Widths and strengths:** SOHO/MDI, [table by J. Schou](http://quake.stanford.edu/~schou/anavw72z/av), l = 0, and the widths for l = 1 above 3,500 microhertz. Widths below 2,200 are upper limits. Only the ratios of the strengths are used; the last two (n = 27, 28) are ours, going on as before.
- **Seen from far away,** the kinds l = 1, 2, 3 have 1.730, 0.884 and 0.167 of the power of l = 0 (GOLF, [Salabert and others 2011](https://arxiv.org/abs/1101.4544), Table 1).
- **Split by the turning:** a note is l + 1 lines, one step of m being 0.43 microhertz (MDI) less Earth's own round of 0.032, so 0.40. How the power is shared: measured by GOLF for l = 2 (0.634) and l = 3 (0.400), Table 2 of the same paper; equal for l = 1. That makes 160 lines.
- **How it is made:** gusts of gas kick each note at random and it dies away in days, which is the same as noise with a peak at the note, as wide as the note is short-lived. We throw dice for every tone under the peaks and add them up. The stretch joins up with itself.
- **Speed.** 168,000 times: the loudest notes near 520 Hz, one second is 1.94 days. 42,000 times, the factor of [Stanford's sounds](https://solar-center.stanford.edu/singing/singing.html), made by A. Kosovichev: near 130 Hz, one second is 11.7 hours; small loudspeakers hardly play it.
- **Made up:** which note swells when (our dice); waves that run with the Sun's turning lean to the right, the others to the left; the loudness. Left out: the hiss of the boiling gas between the notes, the slight lopsidedness of the peaks.

## The pulsars
The loudspeaker moves as the radio brightness does, seen at about 1.4 GHz; at other wavelengths the flash has another shape. The shapes are sums of three bell curves.
| | Turns a second | Shape | Source |
|---|---|---|---|
| Vela | 11.182888898688 (April 2024) | one flash, 1.67% of a turn wide at half height and 3.86% at a tenth: read by us from the 1,024-step profile. (A catalogue has 1.9%.) | [2512.17990](https://arxiv.org/abs/2512.17990); profile: Johnston and Kerr 2017 in the [EPN database](https://psrweb.jb.man.ac.uk/epndb/), CC BY 4.0 |
| PSR B1257+12 | 160.8096586618355 | one broad flash; overtones 1.00, 0.81, 0.64, 0.49, 0.36, 0.26, 0.18, 0.11; fits to about 3.5% | [Konacki and Wolszczan 2003](https://arxiv.org/abs/astro-ph/0305536), [ATNF catalogue](https://www.atnf.csiro.au/research/pulsar/psrcat/) (Manchester and others 2005, AJ 129, 1993); profile: [Kramer and others 1998](https://arxiv.org/abs/astro-ph/9801177) |
| Crab | 29.53215265 on 15 November 2026, 0.0115 less each year; played for 26 December 2026 | main flash, a second 0.4035 of a turn later (0.25 as high), a faint bump before (0.03). Places and widths: Hankins, Tables 2 and 3. Heights: read off their Figure 1 at 1.4 GHz. The second flash then has 0.33 of the light of the first; in the 128-step profile of the EPN database we measure 0.31 | [Jodrell Bank's monthly table](https://www.jb.man.ac.uk/pulsar/crab/crab2.txt) (Lyne, Pritchard and Graham-Smith 1993, MNRAS 265, 1003); [Hankins, Jones and Eilek 2015](https://arxiv.org/abs/1502.00677) |

- **Made up:** the crackle. (A pulsar's radio waves really are noise that swells with the flash, but its colour and strength here are ours.) How much single flashes differ: 12% for Vela, 30% for the Crab, none for B1257+12. The Crab's giant pulses, really up to about 1,000 times the mean ([review](https://arxiv.org/abs/1309.7046)), are twice the mean here, about once in 37 turns. Its main flash is put to the left and the second to the right.
- The soft ceiling flattens the highest tips a little. In the finished sound Vela's flash is 1.78% wide instead of 1.67, the Crab's 1.24 instead of 1.10, and the Crab's second flash is 0.31 as high instead of 0.25.
- No echo: it would sound like extra flashes that the star does not have.

## The flare of SGR 1806−20, 27 December 2004
- Warning burst of about 1 s, flat on top, 142 s before the flash; flash of about 0.2 s, up in 1 ms or less, then falling by e in 65 ms; glow L0 (1 − t / 382 s)^1.54 for 380 s, beating every 7.56 s: [Hurley and others 2005](https://arxiv.org/abs/astro-ph/0502329). The faint rise of 40 ms before the jump and a second bump 0.43 s after the start: [Palmer and others 2005](https://arxiv.org/abs/astro-ph/0503030).
- **The three humps of each turn.** Places and widths, and the floor of 0.1: read by eye off Figure 1 of [Strohmayer and Watts 2006](https://arxiv.org/abs/astro-ph/0608463). The second hump grows while the glow fades, from 0.2 of the first at the start through 0.33 (30 s), 0.56 (92 s) and 0.82 (159 s) to 0.88 (265 s), and the third from 0.13 to 0.31: read off Figure 2 and the long light curve of Palmer 2005 (above 50 keV).
- **When the first hump comes:** 3.4 s after the flash, good to 0.2 s: the middle of the first ten tall humps in that light curve, less whole turns.
- **How much gentler.** The flash was about 633,000 times brighter than the mean of the glow (2e47 erg a second against 1.2e44 erg in 380 s, our sum). Here it is about 13 times stronger than that mean, so next to the glow it is made about 50,000 times gentler.
- **Also gentler than it was:** for about two seconds after the flash the fading light was still brighter than the later humps; here it is about five times weaker, so that the flash stands out. The first two or three humps were 2.5, 1.5 and 1.3 times as tall as the fading formula gives (Hurley 2005, Figure 1); here they follow the formula.
- **Made up:** the hiss and its colour; the height of the small bump 0.43 s after the flash; the loudness of the warning (as strong as a tall hump, in truth one to two times that); the way from left to right with each turn.
- **Left out:** the trembling at 18 to 1,840 Hz that was reported in the glow. Later studies doubt that it lasted ([1808.09483](https://arxiv.org/abs/1808.09483)) or that it was there at all above 17 Hz ([1708.05702](https://arxiv.org/abs/1708.05702)).

## A star that fails (worked out, not measured)
- **The model:** a star of 40 Suns that does not spin, model NR of [Pan, Liebendörfer, Couch and Thielemann 2021](https://arxiv.org/abs/2010.02453). The black hole forms 776 ms after the core bounces. Other models take from under 1 s to about 500 s.
- **All three voices are read off that model's own picture** (Figure 9, top row, both ways of shaking added; colours turned into strengths by its colour bar, every 25 ms): the note from 150 Hz at 100 ms through 960 Hz at 300 ms and 1,910 Hz at 600 ms to 2,300 Hz at the end; a hum at 230 to 360 Hz; a weaker note below the first, late. Good to about 50 Hz. The colours stop at 1e-22, so the last strengths may be too low.
- **Width of the note:** 17 Hz, because a line that wide has 94.55% of its power within 100 Hz, which is what [Vartanyan and others 2023](https://arxiv.org/abs/2302.07092) give for another star that fails (12.25 Suns). **The end:** "abruptly terminates within less than a millisecond" (same paper); here 0.9 ms. It is the one place where a wave is cut on purpose.
- **Made up:** the loudness. It grows less than in the model (strength to the power 0.75) and is softer above 1,200 Hz, for the ear. The random swelling is ours, and we chose dice that do not dip just before the end. Two ears get partly different swelling. The short burst of all pitches at the bounce is left out.

## Safe for ears
Highest point −1.9 dBFS (between the points −1.7), by a soft ceiling that leaves everything below 60% as it is. Loudness as broadcasters measure it (ITU-R BS.1770, `ffmpeg ebur128`), all between −20 and −17 LUFS:
| | Whole | Loudest 0.4 s | | Whole | Loudest 0.4 s |
|---|---|---|---|---|---|
| neutrinos | −18.1 | −12.9 | crab | −19.9 | −19.0 |
| sun | −18.2 | −17.1 | flare | −18.0 | −10.5 (the flash) |
| sun-deep | −17.6 | −15.8 | flare-glow | −18.4 | −11.9 |
| vela | −19.3 | −18.4 | failing | −17.7 | −14.8 |
| planets | −18.3 | −18.2 | failing-slow | −17.3 | −12.8 |

Every sound comes in and goes out over 15 to 20 ms, except the end of the failing star. The flare has one sudden loud moment, so it must never start without a click (`care`).
