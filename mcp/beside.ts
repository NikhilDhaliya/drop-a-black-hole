// Predictions run in a thread beside the server. The physics works in one go: a question it cannot finish would otherwise stop
// the server from hearing anything, even that its agent has left. Here the thread is stopped instead, and the next question gets a new one.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Plain, predict } from './predict.ts';
import type { Ask, Limits, Prediction } from './predict.ts';

interface Question { id: number; ask: Ask; budgetMs: number }
interface Reply { id: number; done?: Prediction; plain?: string; broken?: string }
const MARK = 'drop-a-black-hole: predictions', LATE = 4_000; // ms a prediction may take on top of its budget: to start, and to put it in words

/** The same as `predict`, in the thread. `lateMs`: how long after its time a prediction is given up. */
export function beside(lateMs = LATE): (ask: Ask, limits: Limits) => Promise<Prediction> {
  const waiting = new Map<number, { ok(p: Prediction): void; no(e: Error): void }>(); let thread: Worker | null = null, last = 0;
  const end = (w: Worker, why: Error): void => { if (thread !== w) return; thread = null; void w.terminate(); for (const q of [...waiting.values()]) q.no(why); };
  function open(): Worker {
    if (thread) return thread;
    const w = new Worker(new URL(import.meta.url), { workerData: MARK, stdout: true, stderr: true }); // nothing it says may reach the line to the agent
    w.on('message', (r: Reply) => { const q = waiting.get(r.id); if (r.done) q?.ok(r.done); else q?.no(r.plain !== undefined ? new Plain(r.plain) : new Error(r.broken)); });
    w.on('error', (e: Error) => end(w, e)); w.on('exit', () => end(w, new Error('the thread for predictions ended')));
    w.unref(); return (thread = w);
  }
  return (ask, { budgetMs, signal }) => new Promise((done, failed) => {
    if (signal?.aborted) return failed(new Plain('The call was stopped.'));
    const id = ++last, w = open();
    const over = (): void => { waiting.delete(id); clearTimeout(timer); signal?.removeEventListener('abort', stop); };
    const stop = (): void => { over(); w.postMessage({ stop: id }); failed(new Plain('The call was stopped.')); };
    const timer = setTimeout(() => end(w, new Plain('This could not be worked out in time: the numbers are too extreme for the physics here. Ask for a smaller change or fewer years.')), budgetMs + lateMs);
    waiting.set(id, { ok: (p) => { over(); done(p); }, no: (e) => { over(); failed(e); } });
    signal?.addEventListener('abort', stop, { once: true });
    w.postMessage({ id, ask, budgetMs } satisfies Question);
  });
}

if (!isMainThread && workerData === MARK && parentPort) {
  const port = parentPort, stops = new Map<number, AbortController>();
  port.on('message', (m: Question | { stop: number }) => {
    if ('stop' in m) { stops.get(m.stop)?.abort(); return; }
    const c = new AbortController(); stops.set(m.id, c);
    void predict(m.ask, { budgetMs: m.budgetMs, signal: c.signal }).then(
      (done) => port.postMessage({ id: m.id, done } satisfies Reply),
      (e: unknown) => port.postMessage({ id: m.id, ...(e instanceof Plain ? { plain: e.message } : { broken: e instanceof Error ? e.stack ?? e.message : String(e) }) } satisfies Reply),
    ).finally(() => stops.delete(m.id));
  });
}
