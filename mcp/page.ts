// The link to the open page: serves the built page on this computer only, and talks to it. The contract is in docs/mcp.md.
//   GET  /agent/events?key=K   server-sent events, one command each
//   POST /agent/reply?key=K    the page's answer
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, realpath, rename, rm, stat } from 'node:fs/promises';
import { dirname, extname, join, sep } from 'node:path';
import type { Page } from './tools.ts';
import { NoPage, Plain } from './predict.ts';

export interface PageOptions {
  /** The folder of the project; the built page is in `dist`. */
  root: string;
  /** Another built copy, instead of root/dist. It is never built for you. */
  dist?: string;
  /** First port to try; the next free one is taken. 0: any free port. */
  port?: number;
  log?: (line: string) => void;
  /** Ms a connection may stay silent. */
  patience?: number;
}
export interface PageServer extends Page {
  /** Starts listening (once). Builds the page first if it was never built. */
  open(): Promise<void>;
  close(): Promise<void>;
}

const FIRST_PORT = 5197, TRIES = 20;
const BODY_MAX = 8 * 1024 * 1024; // a picture 1024 wide fits several times over
const SLOW = 12_000; // ms a page has to answer, unless the tool says otherwise
const RELOAD = 3_000; // ms a page may be away while it reloads
const PATIENCE = 10_000; // ms: whoever opens a connection has to say what it wants by then, and be done with it three times later
const LINES = 2000; // open connections at most; one page needs a handful
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

interface Open { n: number; res: ServerResponse }
interface Waiting { page: number; ok(result: unknown): void; no(e: Error): void; timer: NodeJS.Timeout }

export function pageServer(options: PageOptions): PageServer {
  const log = options.log ?? (() => {}), key = randomBytes(24).toString('base64url'), dist = options.dist ?? join(options.root, 'dist');
  const waiting = new Map<number, Waiting>(), retired = new Set<number>(), arrivals = new Set<() => void>();
  let server: Server | null = null, opening: Promise<void> | null = null, port = 0, now: Open | null = null, pages = 0, commands = 0, leftAt = 0, closed = false;
  const stopping = new AbortController(); let building: Promise<void> | null = null;

  // ------------------------------------------------ who may talk to us
  const refuse = (res: ServerResponse, code: number, why: string): void => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', connection: 'close' }); res.end(`${why}\n`); };
  const rightKey = (given: string | null): boolean => { const a = Buffer.from(given ?? ''), b = Buffer.from(key); return a.length === b.length && timingSafeEqual(a, b); };
  /** A page on another site can send requests to this computer. Its Origin gives it away, and after DNS tricks its Host does. */
  function stranger(req: IncomingMessage): string | null {
    const hosts = [`127.0.0.1:${port}`, `localhost:${port}`], host = req.headers.host ?? '', origin = req.headers.origin;
    if (!hosts.includes(host)) return 'This address is not served here.';
    if (origin !== undefined && !hosts.some((h) => origin === `http://${h}`)) return 'Requests from other sites are refused.';
    return null;
  }

  function handle(req: IncomingMessage, res: ServerResponse): void {
    for (const [k, v] of [['x-content-type-options', 'nosniff'], ['referrer-policy', 'no-referrer'], ['cross-origin-resource-policy', 'same-origin'], ['cross-origin-opener-policy', 'same-origin'], ['content-security-policy', "frame-ancestors 'none'"]]) res.setHeader(k, v);
    const why = stranger(req);
    if (why) return refuse(res, 403, why);
    let url: URL;
    try { url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`); } catch { return refuse(res, 400, 'This address cannot be read.'); }
    if (url.pathname.startsWith('/agent/')) {
      const from = req.headers['sec-fetch-site'];
      if (from !== undefined && from !== 'same-origin') return refuse(res, 403, 'Requests from other sites are refused.');
      if (!rightKey(url.searchParams.get('key'))) return refuse(res, 403, 'The key is wrong. Load the page again.');
      if (url.pathname === '/agent/events') return req.method === 'GET' ? listen(req, res) : refuse(res, 405, 'Only GET works here.');
      if (url.pathname === '/agent/reply') return req.method === 'POST' ? answer(req, res) : refuse(res, 405, 'Only POST works here.');
      return refuse(res, 404, 'Nothing here.');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(res, 405, 'Only GET works here.');
    void file(url.pathname, req.method === 'HEAD', res).catch((e: Error) => { log(`Could not send ${url.pathname}: ${e.message}`); if (!res.headersSent) refuse(res, 500, 'The file could not be read.'); else res.destroy(); });
  }

  // ------------------------------------------------ the page itself
  async function file(path: string, headOnly: boolean, res: ServerResponse): Promise<void> {
    let name: string;
    try { name = decodeURIComponent(path); } catch { return refuse(res, 400, 'This address cannot be read.'); }
    if (name.includes('\0')) return refuse(res, 400, 'This address cannot be read.');
    if (name.endsWith('/')) name += 'index.html';
    const base = await realpath(dist).catch(() => null), full = base && (await realpath(join(base, name)).catch(() => null));
    if (!base || !full || !full.startsWith(base + sep) || !(await stat(full)).isFile()) return refuse(res, 404, 'Nothing here.');
    let body: Buffer | string = await readFile(full);
    const page = extname(full) === '.html';
    if (page) { // the key makes this page one that an agent may drive
      const html = body.toString('utf8'), script = `<script>window.__AGENT__={key:${JSON.stringify(key)}}</script>`;
      body = /<head(\s[^>]*)?>/i.test(html) ? html.replace(/<head(\s[^>]*)?>/i, (h) => h + script) : script + html;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(full).toLowerCase()] ?? 'application/octet-stream', 'content-length': Buffer.byteLength(body), 'cache-control': page ? 'no-store' : name.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache' });
    res.end(headOnly ? undefined : body);
  }

  // ------------------------------------------------ commands out
  const write = (o: Open, message: unknown): void => { o.res.write(`data: ${JSON.stringify(message)}\n\n`); };
  function listen(req: IncomingMessage, res: ServerResponse): void {
    // The browser opens a lost line again by itself and says which page it is. One that was told goodbye must stay away.
    const before = Number(String(req.headers['last-event-id'] ?? '').replace(/^page-/, '')) || 0;
    if (retired.has(before)) { res.writeHead(204); res.end(); return; }
    const same = now !== null ? before === now.n : before > 0 && before === pages, old = now, me: Open = { n: same ? before : ++pages, res };
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(`retry: 1000\nid: page-${me.n}\n\n`);
    now = me;
    if (old) {
      if (!same) { retired.add(old.n); write(old, { do: 'bye', why: 'another page' }); drop(old.n, new Plain('The person opened the page a second time, and the new one is driven now. It may not show what was asked last: look with see_screen, then ask again.')); }
      old.res.end();
    } else if (!same) for (const n of owed()) drop(n, new Plain('The page was loaded again before it answered, so it may be back at the beginning. Look with see_screen, then ask again.'));
    res.on('close', () => { if (now === me) { now = null; leftAt = Date.now(); setTimeout(() => { if (now?.n !== me.n) drop(me.n, new NoPage(link.url, true)); }, RELOAD).unref(); } });
    res.on('error', () => {});
    for (const go of [...arrivals]) go();
  }
  /** Gives up on everything a page still owed us. */
  function drop(page: number, why: Plain): void { for (const [id, w] of waiting) if (w.page === page) { waiting.delete(id); clearTimeout(w.timer); w.no(why); } }
  const owed = (): Set<number> => new Set([...waiting.values()].map((w) => w.page));

  // ------------------------------------------------ answers in
  function answer(req: IncomingMessage, res: ServerResponse): void {
    const parts: Buffer[] = []; let size = 0, over = false;
    const tooMuch = (): void => { over = true; refuse(res, 413, `An answer can be ${BODY_MAX / 1024 / 1024} MB at most.`); req.resume(); };
    if (Number(req.headers['content-length'] ?? 0) > BODY_MAX) return tooMuch();
    req.on('data', (d: Buffer) => { if (over) return; size += d.length; if (size > BODY_MAX) { parts.length = 0; tooMuch(); } else parts.push(d); });
    req.on('error', () => {});
    req.on('end', () => {
      if (over) return;
      let m: { id?: unknown; ok?: unknown; result?: unknown; error?: unknown } | null;
      try { m = JSON.parse(Buffer.concat(parts).toString('utf8')) as typeof m; } catch { return refuse(res, 400, 'This is not JSON.'); }
      if (typeof m !== 'object' || m === null || typeof m.id !== 'number' || typeof m.ok !== 'boolean') return refuse(res, 400, 'An answer needs "id" (a number) and "ok" (true or false).');
      const w = waiting.get(m.id);
      if (!w) return refuse(res, 410, 'Nobody waits for this answer any more.');
      waiting.delete(m.id); clearTimeout(w.timer);
      if (m.ok) w.ok(m.result); else w.no(new Plain(typeof m.error === 'string' && m.error ? m.error.slice(0, 500) : 'The page could not do that, and did not say why.'));
      res.writeHead(204); res.end();
    });
  }

  // ------------------------------------------------ starting and stopping
  const beat = setInterval(() => { now?.res.write(':\n\n'); }, 15_000); // so that both ends notice a line that broke
  beat.unref();
  const bind = (s: Server, p: number): Promise<number> => new Promise((ok, no) => {
    const bad = (e: Error): void => { s.off('listening', good); no(e); }, good = (): void => { s.off('error', bad); ok((s.address() as { port: number }).port); };
    s.once('error', bad); s.once('listening', good); s.listen(p, '127.0.0.1');
  });
  async function start(): Promise<void> {
    const there = existsSync(join(dist, 'index.html'));
    if (!there && options.dist) throw new Plain(`There is no built page in ${options.dist}.`);
    // After an update of the code the old page would not know what the new tools ask of it.
    if (!there || (!options.dist && (await newest(join(options.root, 'src'))) > (await stat(join(dist, 'index.html'))).mtimeMs)) {
      building = build(options.root, dist, log, stopping.signal);
      await (there ? building.catch((e: Error) => { if (stopping.signal.aborted) throw e; log('the code is newer than the built page, but building failed: the older page is used'); }) : building);
    }
    if (closed) throw new Plain('The server is stopping.');
    const patience = options.patience ?? PATIENCE;
    const s = createServer({ headersTimeout: patience, requestTimeout: 3 * patience, connectionsCheckingInterval: patience / 5 }, handle), first = options.port ?? FIRST_PORT;
    s.maxConnections = LINES;
    s.on('clientError', (_e, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nconnection: close\r\n\r\n', () => socket.destroy()); else socket.destroy(); }); // not waiting for the other side to hang up
    for (let p = first; ; p = p === 0 || p >= first + TRIES ? 0 : p + 1) {
      try { port = await bind(s, p); break; } catch (e) { if (!['EADDRINUSE', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '') || p === 0) throw new Plain(`No port on this computer could be opened for the page: ${(e as Error).message}`); }
    }
    s.on('error', (e) => log(e.message));
    server = s;
    if (closed) { s.close(); throw new Plain('The server is stopping.'); }
    log(`the page is at http://127.0.0.1:${port}/`);
  }

  const link: PageServer = {
    get url() { return port ? `http://127.0.0.1:${port}/` : ''; },
    connected: () => now !== null,
    open: () => (opening ??= start().catch((e: unknown) => { opening = null; throw e; })),
    waitFor(ms) {
      if (now) return Promise.resolve(true);
      return new Promise((done) => {
        const end = (yes: boolean) => (): void => { clearTimeout(timer); arrivals.delete(came); done(yes); }, came = end(true), timer = setTimeout(end(false), ms);
        arrivals.add(came);
      });
    },
    async send(what, details, timeoutMs = SLOW) {
      if (!now && Date.now() - leftAt < RELOAD) await link.waitFor(RELOAD); // it is being loaded again
      const to = now;
      if (!to) throw new NoPage(link.url, pages > 0);
      const id = ++commands;
      return await new Promise((ok, no) => {
        const timer = setTimeout(() => { waiting.delete(id); no(new Plain(`The page did not answer within ${Math.round(timeoutMs / 1000)} seconds. A browser stops a page that is hidden: ask the person to bring the tab with ${link.url} to the front, or to load it again.`)); }, timeoutMs);
        waiting.set(id, { page: to.n, ok: ok as (r: unknown) => void, no, timer });
        write(to, { id, do: what, with: details });
      });
    },
    async close() {
      closed = true; clearInterval(beat); stopping.abort();
      if (now) { write(now, { do: 'bye', why: 'the agent left' }); now.res.end(); }
      for (const n of owed()) drop(n, new Plain('The server is stopping.'));
      await building?.catch(() => {}); // it takes its half-made page away
      const s = server; if (!s) return;
      await new Promise<void>((done) => { s.close(() => done()); setTimeout(() => s.closeAllConnections(), 150).unref(); });
    },
  };
  return link;
}

/** Builds the page once, next to the real place and then moved there, so that nobody ever sees half of it. Leaves nothing behind when it is stopped. */
async function build(root: string, dist: string, log: (line: string) => void, stop: AbortSignal): Promise<void> {
  const byHand = `In the folder ${root} run "pnpm install" and then "pnpm build" (npm works too), and try again.`;
  let vite: string;
  try { vite = join(dirname(createRequire(join(root, 'package.json')).resolve('vite/package.json')), 'bin', 'vite.js'); } catch { throw new Plain(`The page has not been built yet, and the tool that builds it is not installed. ${byHand}`); }
  const place = join(root, '.cache'), half = join(place, `page-${process.pid}`), away = (path: string): Promise<void> => rm(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  await mkdir(place, { recursive: true });
  // what a server that was killed in the middle of this has left
  for (const old of await readdir(place)) { const pid = Number(/^page-(\d+)(-old)?$/.exec(old)?.[1]); if (pid && !runs(pid)) await away(join(place, old)); }
  log('building the page, this happens once and after an update');
  // Its output must not reach our stdout: that is the line to the agent.
  const said = await new Promise<string>((ok, no) => {
    const p = spawn(process.execPath, [vite, 'build', '--outDir', half, '--emptyOutDir', '--logLevel', 'warn'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000 });
    let out = ''; const more = (d: Buffer): void => { out = (out + d.toString()).slice(-2000); }, kill = (): void => { p.kill('SIGKILL'); };
    p.stdout.on('data', more); p.stderr.on('data', more); p.on('error', no); p.on('close', (code) => ok(code === 0 ? '' : out || `it ended with code ${code}`));
    process.once('exit', kill); stop.addEventListener('abort', kill, { once: true }); if (stop.aborted) kill();
    p.on('close', () => { process.off('exit', kill); stop.removeEventListener('abort', kill); });
  });
  if (stop.aborted) { await away(half); throw new Plain('The server is stopping.'); }
  if (said) { await away(half); log(said); throw new Plain(`The page could not be built. ${byHand}`); }
  const old = join(place, `page-${process.pid}-old`); await away(old); await rename(dist, old).catch(() => undefined); // an older page makes room
  await rename(half, dist).catch(async (e: Error) => { await away(half); if (!existsSync(join(dist, 'index.html'))) throw e; }); // somebody else was quicker
  await away(old);
}
/** When anything in a folder was changed last. */
async function newest(folder: string): Promise<number> {
  let last = 0; for (const f of await readdir(folder, { recursive: true, withFileTypes: true }).catch(() => [])) if (f.isFile()) last = Math.max(last, (await stat(join(f.parentPath, f.name)).catch(() => null))?.mtimeMs ?? 0);
  return last;
}
const runs = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };
