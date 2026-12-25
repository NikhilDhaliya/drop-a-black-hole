#!/usr/bin/env node
// The MCP server: an agent talks to it over stdin and stdout, the open page over http on this computer.
// stdout belongs to the agent. Everything meant for people goes to stderr.
// Settings, all optional: BLACK_HOLE_PORT (first port to try, 0 = any), BLACK_HOLE_DIST (another built copy of the page).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/server';
import type { CallToolResult, ServerContext } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { Place } from '../src/physics/place.ts';
import { beside } from './beside.ts';
import { pageServer } from './page.ts';
import { Plain } from './predict.ts';
import { INSTRUCTIONS, makeTools, use } from './tools.ts';
import type { Answer, Tool } from './tools.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), env = process.env;
const log = (line: string): void => { console.error(`drop-a-black-hole: ${line}`); };
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

const wanted = Number(env.BLACK_HOLE_PORT ?? NaN), built = env.BLACK_HOLE_DIST;
const page = pageServer({ root, log, ...(built ? { dist: built } : {}), ...(Number.isInteger(wanted) && wanted >= 0 && wanted < 65536 ? { port: wanted } : {}) });
const tools = await makeTools(await places()), predict = beside();

/** The places are written apart from this; without them everything else still works. */
async function places(): Promise<Place[]> {
  const file = '../src/physics/places.ts';
  try {
    const file1 = (await import(file)) as Record<string, unknown>, all = Object.values(file1).find((v): v is Place[] => Array.isArray(v) && v.length > 0 && typeof v[0]?.id === 'string' && typeof v[0]?.bodies === 'function');
    if (!all) log('no list of places in places.ts');
    return [...(all ?? []), ...(all && file1.GALAXY ? [file1.GALAXY as Place] : [])]; // the view of the whole galaxy is a place to go to as well
  } catch (e) { log(`no other places yet (${(e as Error).message.split('\n')[0]})`); return []; }
}

// One tool at a time on the page, in the order they were called: "write, change, wait" stays in that order.
let line: Promise<unknown> = Promise.resolve();
async function run(t: Tool, args: unknown, signal: AbortSignal): Promise<Answer> {
  if (!t.usesPage) return use(t, args, { page, signal, predict });
  const stopped = new Promise<Answer>((done) => { const end = (): void => done({ text: 'The call was stopped.', failed: true }); if (signal.aborted) end(); else signal.addEventListener('abort', end, { once: true }); });
  const mine = line.then(async () => { if (signal.aborted) return stopped; await page.open(); return Promise.race([use(t, args, { page, signal, predict }), stopped]); });
  line = mine.catch(() => {});
  return mine;
}
/** Long calls say that they are still at it, if the client asked to hear it. */
function tick(ctx: ServerContext, title: string): () => void {
  const token = ctx.mcpReq._meta?.progressToken;
  if (token === undefined) return () => {};
  let n = 0;
  const timer = setInterval(() => { void ctx.mcpReq.notify({ method: 'notifications/progress', params: { progressToken: token, progress: ++n, message: title } }).catch(() => {}); }, 5000);
  return () => clearInterval(timer);
}

function build(): McpServer {
  const server = new McpServer({ name: 'drop-a-black-hole', title: 'Drop a Black Hole', version }, { instructions: INSTRUCTIONS, maxToolInputElements: 500, logger: { debug: () => {}, warn: (...a: unknown[]) => log(a.join(' ')) } });
  for (const t of tools) {
    server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.input, annotations: { readOnlyHint: t.onlyLooks, destructiveHint: false, openWorldHint: false } }, async (args: unknown, ctx: ServerContext): Promise<CallToolResult> => {
      const done = tick(ctx, t.title);
      try {
        const a = await run(t, args, ctx.mcpReq.signal);
        return { content: [{ type: 'text', text: a.text }, ...(a.picture ? [{ type: 'image' as const, data: a.picture.base64, mimeType: a.picture.mime }] : [])], ...(a.data && !a.failed ? { structuredContent: a.data } : {}), ...(a.failed ? { isError: true } : {}) };
      } catch (e) {
        const known = e instanceof Plain, why = e instanceof Error ? e.message : String(e);
        if (!known) log(`${t.name}: ${e instanceof Error ? e.stack : why}`);
        return { content: [{ type: 'text', text: known ? why : `This went wrong inside the server: ${why}` }], isError: true };
      } finally { done(); }
    });
  }
  return server;
}

const handle = serveStdio(build, { onerror: (e) => log(e.message) });
let leaving = false;
async function leave(): Promise<void> {
  if (leaving) return;
  leaving = true;
  setTimeout(() => process.exit(0), 1500).unref(); // whatever hangs, we go
  await Promise.allSettled([handle.close(), page.close()]);
  process.exit(0);
}
process.stdin.on('end', () => void leave()).on('close', () => void leave()); // the agent is gone
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(s, () => void leave());
log(`${version} is ready`);
