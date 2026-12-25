# Agents: the universe as an MCP server

Using the page by hand can be confusing at first, so people can also connect it to their own agent.

What it is for: someone tells their agent "make the Sun 25 times heavier and tell me what happens to us", and sees it happen on their
own open page while the agent explains it with the true numbers. The agent drives, the visitor watches and may touch anything at any time.

## Shape
```
agent  <- stdio, MCP ->  mcp/server.ts  <- http on 127.0.0.1 ->  the page (src/agent/link.ts)
                              |
                              +- mcp/beside.ts -> mcp/predict.ts: the same physics (src/physics), run without a page, in a thread of its own
```
- The server also serves the built page (`dist/`) on 127.0.0.1, so nothing else has to run. It never opens a browser by itself: it gives the link.
- Perhaps later: the same tools behind a web address, and the page shown inside the chat
  (MCP Apps). So: tool definitions in one file that does not know how it is transported (`mcp/tools.ts`), the link to a page behind one interface.

## Page <-> server
The server puts `<script>window.__AGENT__={key:"..."}</script>` into the `<head>` of the page it serves. Without it the page does nothing new.
- `GET /agent/events?key=K` server-sent events. Each message: `{ "id": 7, "do": "change", "with": { ... } }`
- `POST /agent/reply?key=K` body `{ "id": 7, "ok": true, "result": {...} }` or `{ "id": 7, "ok": false, "error": "plain sentence" }`
- One page at a time: the newest page that connects is the one that is driven; the older one is told `{ "do": "bye" }` and says so quietly.
- Safety: listens on 127.0.0.1 only; a random key per start; refuses a request whose Host is not 127.0.0.1:PORT or localhost:PORT, whose Origin
  is something else, or whose key is wrong; limits body size. Text from an agent reaches the page as text, never as HTML.
- A site that opens the page in a window gets no hold on it (`cross-origin-opener-policy: same-origin`). It can still open it, as a link can: that page is then the
  newest and is driven, and the older one offers "Use this page instead".
- A connection has 10 seconds to say what it wants and 30 to be done with it; at most 2,000 are open at a time.

## What the page can be told (`do`, `with`)
Every command answers with the State below, after it took effect.
| do | with | meaning |
|---|---|---|
| state | `{ body?: id }` | nothing changes; `body` chooses whose facts to give (default: the selected one) |
| go | `{ place: id }` | travel to another place (`lab.places`); only that place exists then |
| look | `{ at: id or "all", distanceAu?, seconds? }` | fly there; `distanceAu` from its centre, `seconds` for a slow flight (at most 60). Answers when the camera has nearly arrived, at most 3 seconds later |
| time | `{ speed?: years per second, playing?: boolean, starAge?: years }` | starAge ends a running experiment; speed 0 stops time; at most 100 years a second while gravity moves everything, else 100 million |
| star | `{ mass: Suns }` | the main star gets another mass (starts an experiment) |
| change | `{ body: id, massTimes?, sizeTimes?, distanceAu?, angle?, radiusMetres? }` | multipliers of the real value (`massTimes` of the main star does the same as `star`: times what the star that is there now weighs in reality, and refused outside 0.08 to 150 Suns or where the page follows no life of it, as for Sirius B); distance from the star, for a moon from its planet; `angle` in degrees the way the planets go, 0 = the x axis; `radiusMetres` only for black holes, their mass follows. Planets and moons get the speed to circle there; a star or a black hole is held until `letGo` |
| run | `{ experiment: id, settings: {} }` | one of EXPERIMENTS |
| add | `{ bodies: [{ name?, made?, suns, distanceAu, stretch?, around?, angle? }], onlyTheStar? }` | adds worlds, stars, dead stars or holes on orbits (`src/physics/build.ts`). `made`: world (default; the weight decides whether it is a planet or a star), whitedwarf, neutron, hole. `onlyTheStar` takes everything else away first. Tried on a copy: all of them, or none with the reason |
| take | `{ body: id }` | takes a body away for good (until `reset`) |
| gravity | `{ times }` | |
| letGo | `{ how?: "still" or "orbit" }` | a body held in place by `change` is let go: from a standstill (default), or with the speed that keeps it circling |
| watchEnd | `{}` | the star's death, at its own pace |
| wait | `{ untilEvent?: true, years?: n, seconds: max 45 }` | let time run until something happens, or so much time has passed on the page, or the seconds are up (default 45, without `untilEvent` and `years` 5). Adds `waited: { until: "event", "years", "seconds", "changed" or "paused", years, seconds }`; the last two: the visitor did something else |
| caption | `{ text, seconds? }` | one or two sentences on the picture, by the agent; at most 320 letters; without `seconds` it stays long enough to read it twice; empty text takes it away |
| picture | `{}` | adds `picture: { mime, base64, width, height }`, JPEG, at most 1024 wide and under 1 MB, once the camera has nearly arrived; no controls and no names in it |
| show | `{ id, settings?, moment?, at? }` | one of the big events (`lab.shows`): opens it, or changes the one that is open. `moment` is the label of one of its moments, `at` 0 to 1 |
| stand | `{ body?: id }` | stand just above a planet or moon and see its sky; without a body, leave it |
| reset | `{}` | everything as it really is, today |

State: `{ place: id, placeName, star, clock, now, starAgeYears (null where no star's life is known), starBirthSuns (the mass that life is worked out for, else null), speedYearsPerSecond, realSpeedYearsPerSecond? (time really
runs slower than the dial says), playing, experiment: string|null, secondsPassed? (since the experiment began), selected, camera: { at, distanceAu },
factsOf: id, facts: [{label, value, note?}], bodies: [{ id, name, kind, massSuns, distanceAu, angleDegrees?, circles, from?, held?, gone? }], events: [{ when, text }],
show?: { id, title, sure, at, moments: [{ at, label, when? }], dials: [{ id, label, now, can }] }, standingOn?: id, note? }`.
- Events: only those since the last answer, newest last: what falls in, breaks or leaves; in the star's own life its stages, the planets it takes, and its end.
- `circles`: the id of the body it is on an orbit round right now; null if it only passes by, falls, or is held (`held: true`). `distanceAu` and `angleDegrees`
  are counted from that body, or from `from` where that is given.
- After a command about one body, `facts` are about that body (`factsOf`), without changing what the visitor has selected.
- `note`: a sentence for the person, today only this one: the page is in the background, where a browser draws nothing and time stands still. Changes are still
  made there; `wait` and `picture` answer with an error that says so.
- `show`: one of the big events is on the screen; clock, now, facts and events are then its own. Any command that changes or looks at the place puts it away first.

The visitor always wins: a hand on the camera ends a slow flight, a body in the visitor's hand cannot be moved by the agent, and the visitor can disconnect the
agent (sign at the top right). `bye` with `why: "the agent left"` means that the server stops: the page then looks for a new one for about a minute (its key is
in the page that the server gives out), and once more whenever its tab comes to the front.

## Rules for the tools
- Few tools, named by what a person would ask for, with units in the names of the fields. Each description says when to use it and gives one example.
- Every answer is text an agent can quote: plain sentences with units first, then the numbers as structured content. Never a wall of JSON.
- What science does not know is said in the answer (will Earth survive the giant Sun, which stars explode), and so is what this simulator simplifies.
- A mistake gets a sentence that says how to do it right (unknown body: the list of bodies).
- No tool hangs: a command to the page has its own limit (12 seconds, longer where the page needs it), all commands of one tool together have 35 seconds,
  `wait_for_event` the seconds asked for and 20 more. A prediction that does not come to an end is stopped 4 seconds after its time, and the next one works.
- What the page would refuse half way is refused before anything is changed.
- When the agent leaves, the server ends at once, also in the middle of a build or a prediction. A server that was killed leaves its half-built `.cache/page-<id>`; the next build removes it.
- If no page is open: tools that need one say so with the link. `predict` and `star_life` always work.
