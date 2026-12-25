# Today's puzzle

One puzzle a day, the same for everybody whose calendar shows that day. It starts at midnight where the visitor is, and the planets stand
where they really stand at 0:00 in Greenwich on that date. The page only sets the start. Then gravity decides, the same gravity as in every
other experiment here.

| File | What it is |
| --- | --- |
| `src/daily.ts` | What the page needs: `dailyFor(date)`, `start(lab, values)`, `see(lab)`, `shareText(...)` |
| `src/daily-kinds.ts` | The nine kinds: their words, how each start is built, how a try is judged |
| `src/daily-list.ts` | The days, one line each. Made by the tool, not by hand |
| `tools/daily.mjs` | Makes the list and proves it |
| `tests/daily.test.mjs` | Checks the list, the words and the numbers, and plays every 41st day through |

## The rules

1. Read what is asked. There is one dial, on about every 15th day there are two, and nothing else.
2. Set the dials and press Start. A try mostly takes 5 to 20 seconds.
3. The page says how it went in one sentence, and which way to turn a dial next.
4. The number of tries is the score. There is no limit.

Changing anything else (a body, the strength of gravity) ends the try. Slowing time down, stopping it and looking back are allowed.

## The nine kinds

| Kind | What is asked | Dials |
| --- | --- | --- |
| `year` | Make the Sun lighter or heavier so that a planet's year gets a given length | The Sun's weight |
| `out` | Something as heavy as 13 to 250 Jupiters crosses a planet's path. Send it at the moment when its pull throws the planet out | The day |
| `launch` | Send a probe from one planet to another. Find the launch window | The day, on some days also the speed |
| `sling` | A probe is about to pass a giant planet. Push it a little, so that the planet throws it out of the solar system, or down to the Sun | The push |
| `zone` | Put Earth under another star so that its seas stay liquid | The speed, on some days also the distance |
| `star` | A star flies through the solar system. It has to take exactly the planets that are named | How near it comes |
| `moon` | Slow a moon down so that it falls close past its planet and is not torn apart, or so that it is torn into a ring | The speed left |
| `lighter` | Take weight from the Sun in one moment, so that exactly the named planets fly off | The part taken |
| `shot` | Jules Verne's cannon: hit the Moon, or pass it closely | How far ahead to aim, on some days also the speed |

## How a try is judged

- The verdict comes from places and speeds in the world, never from the settings.
- How near two bodies came is worked out between two pictures, from their places and speeds before and after. So a slow computer sees the same nearest point as a fast one.
- "Left for good" means: faster than the escape speed from the Sun at that moment.
- The hint after a try comes from what happened, for example "The probe got there 40 days before Mars". For `launch` with one dial the
  known launch window only decides between "earlier" and "later", because the window also comes back later.

## How the days are made

`node tools/daily.mjs make I N` goes through the days. For each day it makes up puzzles of the kind that is due and plays each of them over the
whole dial, at about 100 settings (17 by 17 with two dials). It keeps one only if all of this holds:

- A blind guess wins in 3 to 15% of cases.
- With one dial, no answer lies in the outer 4% of it. With two dials there is an answer with other answers around it, away from the ends.
- There is room: at least two neighbouring settings win.
- The hint points towards an answer from at least 95% of the settings that lose.
- A simple player gets there in 6.2 tries or fewer on average over 60 games, and nine times out of ten in 10 or fewer. This player starts anywhere, turns the
  dial it is told to turn the way it is told, and goes to about the middle of what is left.
- With every body in it, the known answer wins with 240, 900 and 2,100 steps for the whole try. The first setting of the dials does not win, and neither do their ends.

To be quick, the search leaves out bodies that do not matter (moons of other planets, Pluto and so on). The proof afterwards uses all of them.

Of the fair ones it takes one whose number of tries is near the aim for that weekday: 2.8 on Mondays, rising to 4.9 on Sundays. The aim is not always reached, see below.
The same kind never comes on two days running, and mostly not again for four days or more. No question is asked twice.

To make the list again (about two and a half hours on three cores, and three quarters of an hour more for the proof):

```
node tools/daily.mjs make 0 3 &  node tools/daily.mjs make 1 3 &  node tools/daily.mjs make 2 3 &  wait
node tools/daily.mjs fill 0 3 1 &  node tools/daily.mjs fill 1 3 1 &  node tools/daily.mjs fill 2 3 1 &  wait   # parts that asked the same thing; again with 2 at the end
node tools/daily.mjs join
node tools/daily.mjs prove 0 3 &  node tools/daily.mjs prove 1 3 &  node tools/daily.mjs prove 2 3 &  wait
node tools/daily.mjs table
```

## Numbers

Checked on 25 December 2026. The list has 744 days, from 26 December 2026 to 7 January 2029, in 23.3 KB (the kinds and their words are another 52 KB before the page is packed).
A blind guess wins in 7.3% of cases on average (3.0 to 15.0%), the simple player needs 3.7 tries on average (2.5 to 5.6, by day).

| Kind | Days | A blind guess wins | Tries of the simple player (easiest to hardest day) | Nine of ten games within (worst day) |
| --- | --- | --- | --- | --- |
| `year` | 127 | 3.3 to 13.2%, mean 6.1% | 3.8 (2.7 to 4.9) | 7 |
| `out` | 45 | 3.0 to 14.3%, mean 7.1% | 4.1 (2.8 to 5.6) | 10 |
| `launch` | 90 | 3.0 to 15.0%, mean 7.2% | 3.9 (2.6 to 5.3) | 7 |
| `sling` | 121 | 4.9 to 14.9%, mean 8.9% | 3.4 (2.6 to 4.5) | 10 |
| `zone` | 126 | 3.1 to 11.5%, mean 6.8% | 3.6 (2.7 to 4.6) | 7 |
| `star` | 83 | 4.0 to 15.0%, mean 9.0% | 3.3 (2.5 to 4.5) | 7 |
| `moon` | 24 | 5.9 to 14.9%, mean 9.7% | 3.2 (2.6 to 4.1) | 5 |
| `lighter` | 4 | 3.3 to 8.6%, mean 5.2% | 4.2 (3.3 to 4.8) | 6 |
| `shot` | 124 | 3.1 to 12.1%, mean 6.0% | 3.7 (2.5 to 4.7) | 7 |

| Weekday | Days | A blind guess wins | Tries of the simple player (easiest to hardest day) | Nine of ten games within (worst day) |
| --- | --- | --- | --- | --- |
| Monday | 106 | 3.0 to 15.0%, mean 9.8% | 3.1 (2.5 to 5.1) | 7 |
| Tuesday | 106 | 3.3 to 15.0%, mean 8.5% | 3.4 (2.7 to 5.1) | 7 |
| Wednesday | 106 | 3.3 to 15.0%, mean 8.3% | 3.5 (2.6 to 5.6) | 10 |
| Thursday | 106 | 3.0 to 14.3%, mean 7.0% | 3.7 (2.8 to 5.2) | 10 |
| Friday | 106 | 3.0 to 14.8%, mean 6.2% | 3.8 (2.7 to 5.4) | 9 |
| Saturday | 107 | 3.1 to 14.0%, mean 5.6% | 4.1 (2.6 to 5.0) | 10 |
| Sunday | 107 | 3.0 to 14.3%, mean 5.6% | 4.1 (2.6 to 5.1) | 10 |

So Mondays are the easiest days and weekends the hardest, but the difference is about one try, less than aimed for.

**The proof** (`prove`) played all 744 days again with every body in them:

- The known answer won on every day at 10, 30 (with frames of uneven length), 60 and 144 pictures a second: 2,976 of 2,976.
- 1,488 other settings, picked at random, had the same outcome and the same hint at 12 pictures a second (uneven) and at 120.
- The first setting of the dials never wins, nor does any end of a dial. Three days did not pass this at first and were made again.
- The search with fewer bodies named the same winner as the full world in 1,483 of the 1,488 cases. The five others were not looked into one by one; the known answers are safe, because they were played in the full world.
- The numbers in the sentences can differ in their second digit between a slow and a fast screen (the nearest pass at Uranus: 76,000 or 81,000 km),
  because a win is told as soon as it is seen. The verdict did not.

**Time.** Half of all tries take more than 9 seconds; the longest took 23, and `star` always takes 18. The page adds about a second before it starts, and a slow computer takes longer.
Some are over in 2 or 3 seconds: an Earth without speed drops straight into its star, a shell that is too slow drops back.
**Work.** One step with its judgement takes 0.1 ms (`zone`) to 2 ms (`year`) on average on the computer it was made on. The dearest are years of Uranus and Neptune under a heavy
Sun: up to 9 ms, the limit the page sets itself, because Mercury races round the Sun while decades go by.

## Checked against what is known

- Launch windows come back every 780 days (Earth and Mars), 584 (Earth and Venus) and 399 (Earth and Jupiter), the usual textbook numbers.
- Earth's new year under a lighter Sun: 795 days at 75% at the end of December. The energy of the path gives the same within 1%.
- With exactly half of its weight taken, the Sun just loses a planet on a round path. Real paths are a little oval, so each planet has its own limit on each day:
  Mercury's lies between 40 and 60%, Earth's between 49 and 51%. That is why `lighter` can ask for single planets.
- A shot straight up at 11.0 km a second turns back after about 190,000 km. At 11.1 it reaches the Moon, at 11.19 it leaves Earth for ever.
- Gliese 710 passes in 1.3 million years at more than 10,000 AU: Bailer-Jones 2022, arXiv 2207.06258, and de la Fuente Marcos 2022, arXiv 2206.14443.
- Stars with names (Proxima, Alpha Centauri A, TRAPPIST-1, 55 Cancri) have their measured weight, size, heat and light, from `docs/credits-places.md`.

## What is simplified

- Probes and shells only coast. There is no air: a real shell would burn up at once.
- When the Sun gets lighter or heavier, only its pull is used. A real star of another weight would also shine differently.
- A probe starts at the edge of the space that its planet rules, already at its speed. The rocket's climb is left out.
- In the `zone` puzzles Earth comes without the Moon, and the life zone is the page's own (Kopparapu 2014).
- The stars, brown dwarfs and probes that come by are made up. The places of the planets are real.
- In `launch` the world starts on the launch day. Planets are placed for that day from the tables, not moved there by the simulation.
