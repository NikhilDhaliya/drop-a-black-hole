# Shows: the big events of the universe

Two rules come before the rest. Strict physics only: nothing is shown that is not published science. And a show is on the menu only when it is finished;
until then it is not listed anywhere. Few finished shows are better than many half-made ones.

A show is a place of its own, like the solar system is: only it is drawn. It lasts one to three minutes at its own pace, has a timeline one can drag
(the same ribbon place at the bottom), at most four dials that change the physics while it runs, true numbers in simple English, and it says whether what it
shows is **measured**, **predicted by accepted theory**, or **not known**. An agent can start it and set its dials like a person can.

## Physics first
Each has a physics file with no screen in it (`src/physics/*.ts`): TypeScript that Node 22 runs directly, only typed arrays and plain objects, no DOM, no three.js,
seeded random numbers, able to run in a Worker, with tests against published numbers. The picture reads its state every frame.
Where little changes to the eye, a show may run its time line faster (`hurry` in `src/shows/show.ts`); the clock stays true.

| id | physics file | what one sees |
|---|---|---|
| fall | fall.ts | Falling into a black hole of any mass: from far away (it slows, reddens, fades, never seen to cross) and riding along (the sky closes in, the edge is passed without a sign, the end at the centre). When it is torn apart, and what: a person, a ship, the Moon, Earth, the Sun |
| merge | merge.ts | Two black holes, or two neutron stars, circle closer and become one. The ripple in space, as a line and as sound. The real events can be chosen (GW150914, GW170817 ...) |
| shred | shred.ts | A star comes too close to a black hole and is pulled into a stream; half falls back, half flies off |
| andromeda, pairs | collide.ts | The Milky Way and Andromeda, with measured motions, for ten billion years; with the uncertainty as a dial; with dark matter or without. Also famous pairs: M51, the Antennae, the Cartwheel |
| cosmos | cosmos.ts | From the first moments to today and on: heat, first atoms' cores, first light, dark time, first stars, galaxies. Change what the universe is made of and see another history and end |
| planets | planets.ts | Dust and rock around a young star become planets |
| impact | impact.ts | Something hits Earth: any size, speed, material and place; the map shows how far fire, blast and shaking reach. Real cases: Tunguska, Chelyabinsk, Arizona, Chicxulub, Apophis |
| sizes | sizes.ts | Twenty real things side by side at one scale, from a neutron star to all that can be seen |
| drop | drop.ts | The same fall, or the same jump, on thirteen worlds side by side in real time |
| ring | ring.ts | A moon comes too close to Earth, Mars, Jupiter or Neptune, breaks up and winds up into a ring |
| magnetar | magnetar.ts | A flight from about 2,500 AU to the ground of the strongest magnet known; then its crust breaks |
| storm | storm.ts | A cloud from the Sun crosses to Earth, presses on its magnetic shield and lights the sky; five real cases |
| hawking | hawking.ts | A black hole leaks away (Hawking); its last second |
| fast | fast.ts | Flying close to the speed of light: the stars crowd ahead, turn blue in front and red behind; the clock on board slows |
| rocket | rocket.ts | A Saturn V from the pad to orbit, to the Moon and home, or not: lean, load, push and aim can be changed |
| clocks | clocks.ts | Two twins, two clocks: one circles close to a black hole and comes home younger; GPS, S2, the hole of the film, M87* |
| shell | shell.ts | Mercury is taken apart into thin sheets round the Sun (a Dyson swarm); what is seen from outside, from inside and from Earth |
| others | others.ts | The Drake equation in our own galaxy: civilisations light up, call out and fall silent; our own radio at its true size |

## Settings without a dial
`Show.more` holds settings that links and agents know but the screen has no dial for (the exact numbers of a real event, for example); `presets` are the real cases.
`Need` and presets are the only things an agent has to know: `mcp/tools.ts` reads them from the page. `BIG_EVENTS` there says when to use a show; a test compares it with `SHOWS`.
