# Contributing

Thank you for looking. Three kinds of help are welcome:

- **A number is wrong.** Open an issue, say which number and where, and give a source. This is the most useful help of all.
- **Something is broken**, above all on a real phone.
- **Something new**: a fix, a new big event, one of the open ideas at the end of this page.

For anything larger than a small fix, please open an issue first and say what you plan. It saves you work if it does not fit.

## Set up

You need Node 22.18 or newer and pnpm.

```sh
git clone https://github.com/NikhilDhaliya/drop-a-black-hole.git
cd drop-a-black-hole
pnpm install
pnpm dev       # http://127.0.0.1:5190
```

Node runs the TypeScript files directly, so there is no build step for tests or for the MCP server. Because of that, files in `src/physics/` and `mcp/` import each other with the `.ts` ending, and types are imported with `import type`.

In the browser's console the page is `lab`. A few things to try:

```js
lab.run('hole', { radius: 2953, distance: 2, motion: 'still' })   // an experiment, with its settings
lab.setMass(25)                 // the star's weight, in Suns
lab.openShow('fall')            // a big event, by its id
lab.host.seek(0.5)              // the middle of it
lab.reset()
```

`lab/` has one test page for each drawn part, for example `http://127.0.0.1:5190/lab/star.html`.

## Test

| What | Command | Needs |
| --- | --- | --- |
| Types | `pnpm check` and `pnpm check:mcp` | Node |
| Unit tests | `pnpm test` (357 tests, one to four minutes) | Node |
| One file of them | `node --test tests/star.test.mjs` | Node |
| The real page | `node tests/check-app.mjs` (a few minutes) | Chrome, and `pnpm dev` running |
| Gravity, a second way | `node tests/check-world.mjs` (about five minutes) | Node |
| A picture and frame times | `tools/snap / shots/out.png --fps` | Chrome, `pnpm dev` running, and `flock` (Linux) |

Things to know:

- **The unit tests** compare the physics with published numbers. A few of them also measure how long a piece of work takes, so on a slow or busy computer one of those can fail. Run that file again by itself before you look for a fault.
- **The browser check** opens headless Chrome with a real graphics card and goes through every experiment, every big event with every choice it offers, the film bar, the puzzle and the links. Chrome is looked for at `/usr/bin/google-chrome`; set `CHROME` if yours is somewhere else. Run it when you change anything a visitor can see.
- **`tests/check-world.mjs`** is worth the five minutes when you touch `src/physics/world.ts`.
- **On a pull request**, and on every push to `main`, GitHub runs the type checks, the build and the unit tests. It does not run the browser check or `check-world`: there is no Chrome with a graphics card there. So please say in the pull request whether you ran the browser check yourself.

## The rules that keep it honest

These are the reason the project exists. A change that breaks one of them will not go in, however good it looks.

1. **Only published physics.** Everything on the page is one of three things, and the page says which: measured, what accepted theory predicts, or not known. Ideas that no measurement supports do not belong here.
2. **Every number has a source.** It goes into `docs/credits-<part>.md` with a link, next to what was simplified and what was left out. If you could not open the paper and took the number from somewhere else, say that too. The short version for visitors is in `src/ui/sources.ts`.
3. **Say what is chosen for the eye.** Colours, brightness and speeds that are not real are allowed where the real thing could not be seen. They are named as such in the credits file, and where it matters on the page.
4. **Nothing is scripted.** An experiment is only a change to the starting state. After that the same gravity runs as everywhere else. If the Sun gets 25 times heavier, Earth falls because the numbers say so.
5. **A big event is listed only when it is finished.** Until then it is in no menu.
6. **60 pictures a second** at 1440 x 900 on a laptop with a modest graphics card. Heavy work goes into a Worker or onto the graphics card. `tools/snap` with `--fps` measures it.
7. **Plain words.** English that a 14-year-old reads easily: "Earth fell into the Sun", not "orbital decay event". No jokes in the text.
8. **A quiet page.** The picture fills the screen and there is very little interface: one typeface, plain sentences and numbers, thin lines. No badges, no cards with shadows, no labels in capitals, no science-fiction decoration.
9. **Copied code needs a licence that allows it**, and a line in the credits file and in `CREDITS.md`.
10. **The page loads nothing from other sites**, and there is no tracking. Please keep it so.

Three smaller things that are easy to get wrong:

- Physics files have no screen in them: no DOM, no three.js, random numbers only from a seed. That is what lets Node test them and a Worker run them.
- New state that an experiment changes has to go into `keepRest` and `back` in `src/main.ts`. Otherwise the film bar shows something else on the second look than on the first.
- The browser keeps a visitor's results under the keys `puzzle`, `puzzles`, `done:<goal>` and `been`. Do not rename them.

## How to add a big event

The big events are the entries under "See it happen". [`docs/shows.md`](docs/shows.md) says what one is; `src/shows/show.ts` is the exact contract. In order:

1. **The physics first**, in `src/physics/<name>.ts`, with no screen in it. Typed arrays and plain objects only, so that it can run in a Worker. It should be able to give the state for any moment, forwards, backwards or after a jump, because the time line can be dragged.
2. **Tests** in `tests/<name>.test.mjs`, against published numbers. If you can, work the main numbers out a second way that shares no code with the first.
3. **The sources** in `docs/credits-<name>.md`: every number with its link, what is simplified, what is chosen for the eye, what is left out.
4. **The picture** in `src/shows/<name>.ts`. It exports a `Show`: an id, a title, one plain sentence for the menu, at most four dials (`needs`), and the real cases as `presets`. Its `open()` gives back a `ShowRun`, which draws the moment `at` (0 to 1), names the parts of the time line, and gives the words: the clock, what is happening now, the facts, and `sure` (measured, traced, predicted or unknown). Lines and glows are transparent and add up. Solid things need `transparent: true` in their material too, or they are drawn before the sky and come out black.
5. **While you build it**, put it into `TRIAL` in `src/shows/index.ts`. Then only `lab.openShow('<id>')` in the console finds it.
6. **For visitors**, add its entry to `src/ui/sources.ts` ("Where the numbers come from").
7. **When it is finished**, move it to `SHOWS`. Add it to `BIG_EVENTS` in `mcp/tools.ts` with a few words on when an agent should use it. A test compares the two lists, and another keeps everything an agent has to read under 27,500 characters. About 450 are free, so the words must be short. Add a row to the table in `docs/shows.md` and the name of the credits file to `CREDITS.md`.
8. **Check it**: `pnpm test`, then `node tests/check-app.mjs`, which walks every show in `SHOWS` at five moments with every choice and both ends of every dial. Look at it at a phone size (390 x 844) as well, and measure the frame times.

## Open ideas

Not built yet. If one of these interests you, open an issue and say so:

- **Real phones.** The page has hardly been tried on them. A report from yours helps: which phone and browser, what went wrong, a screenshot.
- **Looking round by turning the phone.** It needs a real phone to test.
- **A quasar**: a giant black hole being fed.
- **How distances are measured**, step by step, from the Sun to the far galaxies.
- **The life of a galaxy.**
- **Two universes side by side**, to compare one change.
- **The weather of a star** as a part of its own: flares and spots.
- **The sky of any date**, and real eclipses.

Small things that first visitors missed:

- A view of Earth at its true size beside a white dwarf.
- Closing lines for "Take the Sun away" that say how it ended.
- A switch between °C and K.

Known faults that nobody has fixed:

- The rocket launch drops some frames on a modest laptop.
- Two black holes with weights near 1 to 25 and a spin of -0.6 to -0.4 reach their strongest moment too early.
- A torn star that passes a heavy hole at a shallow depth disagrees with one published rule.
- Black holes in the experiments do not spin, and a body that is added is felt at once instead of at the speed of light.

Good first jobs:

- **Check a number.** Pick a credits file, open its sources, and compare. Some files say plainly that a link was written from memory or that a paper was not opened (`docs/credits-starlook.md`, `docs/credits-world.md`, `docs/credits-magnetar.md`). Those are the best places to start.
- **Real pictures for six worlds.** Io, Europa, Ganymede, Callisto, Titan and Pluto are drawn from tinted pictures of the Moon or Venus. Maps in the public domain exist.
- **`tools/snap` on macOS and Windows.** It uses `flock`, which they do not have.
- **Try every experiment on your phone** and write down what is hard to reach with a thumb.

Not for now: ideas that are published but that no measurement supports yet, such as the inside of a black hole opening into a new universe. They may get a place of their own one day, clearly apart from the rest.

## Pull requests

- Keep one pull request to one thing.
- Say what you changed, how you checked it, and whether you ran the browser check.
- New numbers come with their sources in the same pull request.
- By sending a pull request you agree that your code is under the MIT licence of this project.
