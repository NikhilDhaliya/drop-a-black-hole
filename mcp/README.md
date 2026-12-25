# Drop a Black Hole for your agent

This is an MCP server. It lets an agent (Claude, Cursor, Copilot and others) drive the simulation on a page in your own browser while it
explains what you see. Say "put a black hole of 10 km next to the Sun, 2 AU away", watch it happen, and ask what it did to Earth.
You can touch the page yourself at any time.

It is not on npm. You run it from a copy of this repository on your computer.

## 1. Get it ready
You need [Node.js](https://nodejs.org) 22.18 or newer (`node --version`). In the top folder of the repository:

```sh
pnpm install     # or: npm install
pnpm build       # or: npm run build
```

If you leave out the second step, the server builds the page by itself the first time. After you change or update the code, run it again.

## 2. Tell your agent about it
Every agent needs the same thing: the command `node` with the full path of `mcp/server.ts`. In the examples the folder is
`/path/to/drop-a-black-hole`; put yours there (`pwd` shows it). On Windows a path in a JSON file has two backslashes each time: `C:\\Users\\you\\drop-a-black-hole\\mcp\\server.ts`.

**Claude Code**, for all your projects:

```sh
claude mcp add --scope user drop-a-black-hole -- node /path/to/drop-a-black-hole/mcp/server.ts
```

`claude mcp list` shows whether it connects. `claude mcp remove drop-a-black-hole` takes it away.

**Claude Desktop**: Settings, Developer, Edit Config. Add this to the file, then quit Claude Desktop completely and start it again.

```json
{
  "mcpServers": {
    "drop-a-black-hole": {
      "command": "node",
      "args": ["/path/to/drop-a-black-hole/mcp/server.ts"]
    }
  }
}
```

**Cursor**: the same text in `~/.cursor/mcp.json` (all projects) or `.cursor/mcp.json` (one project), with `"type": "stdio",` before `"command"`.

**VS Code with Copilot**: the same text in `~/.copilot/mcp-config.json`, with `"type": "stdio",` before `"command"` and `"tools": ["*"]` after `"args"`.

**Any other agent** that can start a local (stdio) MCP server: command `node`, one argument, the full path of `mcp/server.ts`.

## 3. Use it
Ask for something. The first time the agent gives you a link such as `http://127.0.0.1:5197/`. Open it on the same computer, put the window
next to the chat, and keep it in front: browsers stop drawing a page that is hidden, and then time stands still there.

Things to say:
- Show me the solar system in 5 billion years.
- Put a supermassive black hole at Neptune's distance. Now bring it closer.
- Make the Moon twice as big. What happens to the tides?
- Blow up a star of 20 Suns. Swap the Sun for Betelgeuse. What if Earth stopped?
- Make time go faster. Explain on the screen what I am seeing. Put everything back.

Questions that need no page ("how long does a star of 20 Suns live?", "when would Earth fall into the Sun?") are worked out by the server itself, with
the same physics.

## What the agent can do
| Tool | What it does |
|---|---|
| `see_screen` | A picture of the page, the time, what happened, the numbers of a body |
| `go_to` | Look at a body or the whole system, travel to another star, or see the whole Milky Way |
| `go_to_time` | Millions and billions of years ahead or back, or back to an earlier day of the experiment that runs |
| `set_speed` | Time faster, slower, stopped |
| `change_sun` | Another mass, or a real star in the Sun's place |
| `watch_star_die` | The end of a star of any mass |
| `add_black_hole` | From 1 mm to 6.5 billion Suns, at any distance |
| `change_body` | Weight, size and distance of a planet, moon, star or black hole |
| `add_bodies` | New planets, moons and stars on their own paths, or a whole system of your own |
| `take_away` | Makes one body disappear |
| `run_experiment` | The ready-made experiments of the page |
| `show_big_event` | The Big Bang, falling into a black hole, a torn star, merging holes, colliding galaxies: any moment, any settings |
| `stand_on` | The sky of a planet or moon, everything as large as it is there |
| `wait_for_event` | Lets time run until something happens |
| `write_on_screen` | A caption on the picture |
| `put_everything_back` | Everything as it really is, today |
| `predict` | Works out what would happen, without the page |
| `star_life` | How a star of some mass lives and ends |

## What it can reach
Only the simulation. The page and the server talk on your own computer (127.0.0.1); other computers cannot reach them, and pages of other sites are refused.
Nothing is sent to the internet by the server. What the agent reads in the answers goes to the company behind your agent, like the rest of your chat.
The server stops when your agent does.

Other people who are logged in to the same computer could open the page too.

## If something does not work
- **The agent does not see the tools.** Run `node /path/to/drop-a-black-hole/mcp/server.ts` yourself. It should print `drop-a-black-hole: 0.1.0 is ready` and wait
  (Ctrl+C ends it). `Unknown file extension ".ts"` means that Node.js is too old. Some apps do not find `node`: write its full path (`which node`, on Windows `where node`) as the command.
- **The page says that the agent is lost.** The agent was closed or started again. Ask it for the link once more: the number at the end may have changed.
- **Two pages are open.** The one that was opened last is the one that is driven.

Two settings, given as environment variables: `BLACK_HOLE_PORT` is the first port to try (5197 if left out; when it is taken the next free one is used), and
`BLACK_HOLE_DIST` is the folder of another built copy of the page.

## For developers
`server.ts` starts everything · `tools.ts` the tools and their words, without knowing how they are transported · `page.ts` the link to the open page ·
`predict.ts` the physics without a page, `beside.ts` runs it in a thread of its own, so that a hard question cannot stop the server. The contract with the page is [docs/mcp.md](../docs/mcp.md). Tests: `node --test tests/mcp.test.mjs tests/link.test.mjs`. Types: `pnpm check:mcp`.
Node runs the TypeScript directly, so the server has no build step.
